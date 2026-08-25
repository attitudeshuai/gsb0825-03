import {
  Box,
  Button,
  Flex,
  Heading,
  Input,
  InputGroup,
  InputLeftElement,
  Select,
  SimpleGrid,
  Text,
  useDisclosure,
  useToast,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Badge,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalFooter,
  ModalBody,
  ModalCloseButton,
  FormControl,
  FormLabel,
  Textarea,
  HStack,
  IconButton,
  AlertDialog,
  AlertDialogBody,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogContent,
  AlertDialogOverlay,
} from '@chakra-ui/react'
import { useEffect, useRef, useState } from 'react'
import { FiSearch, FiPlus, FiEdit, FiTrash2, FiEye, FiAlertOctagon } from 'react-icons/fi'
import { equipmentAPI } from '../services/api'

const statusMap: any = {
  normal: { label: '正常', color: 'green' },
  warning: { label: '预警', color: 'yellow' },
  fault: { label: '故障', color: 'red' },
  maintenance: { label: '保养中', color: 'blue' },
  scrapped: { label: '已报废', color: 'gray' },
}

export default function Equipment() {
  const [equipments, setEquipments] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [keyword, setKeyword] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [selectedEquipment, setSelectedEquipment] = useState<any>(null)
  const [isView, setIsView] = useState(false)
  const [scrapModalOpen, setScrapModalOpen] = useState(false)
  const [scrapReason, setScrapReason] = useState('')
  const [deleteId, setDeleteId] = useState<number | null>(null)
  const { isOpen: isDeleteOpen, onOpen: onDeleteOpen, onClose: onDeleteClose } = useDisclosure()
  const cancelRef = useRef<any>()
  const toast = useToast()
  const { isOpen, onOpen, onClose } = useDisclosure()

  const [formData, setFormData] = useState({
    code: '',
    name: '',
    category: '',
    model: '',
    manufacturer: '',
    serialNumber: '',
    location: '',
    status: 'normal',
    responsiblePerson: '',
    description: '',
  })

  useEffect(() => {
    loadEquipments()
  }, [page, keyword, status])

  const loadEquipments = async () => {
    try {
      const response = await equipmentAPI.list({
        page,
        pageSize: 10,
        keyword,
        status,
      })
      setEquipments(response.data.items)
      setTotal(response.data.total)
    } catch (error) {
      toast({
        title: '加载失败',
        status: 'error',
        duration: 2000,
      })
    }
  }

  const handleSubmit = async () => {
    try {
      if (selectedEquipment) {
        await equipmentAPI.update(selectedEquipment.id, formData)
        toast({ title: '更新成功', status: 'success', duration: 2000 })
      } else {
        await equipmentAPI.create(formData)
        toast({ title: '创建成功', status: 'success', duration: 2000 })
      }
      onClose()
      loadEquipments()
    } catch (error: any) {
      toast({
        title: selectedEquipment ? '更新失败' : '创建失败',
        description: error.response?.data?.message,
        status: 'error',
        duration: 3000,
      })
    }
  }

  const handleEdit = (equipment: any) => {
    setSelectedEquipment(equipment)
    setFormData({
      code: equipment.code,
      name: equipment.name,
      category: equipment.category || '',
      model: equipment.model || '',
      manufacturer: equipment.manufacturer || '',
      serialNumber: equipment.serialNumber || '',
      location: equipment.location || '',
      status: equipment.status,
      responsiblePerson: equipment.responsiblePerson || '',
      description: equipment.description || '',
    })
    setIsView(false)
    onOpen()
  }

  const handleView = (equipment: any) => {
    setSelectedEquipment(equipment)
    setFormData({
      code: equipment.code,
      name: equipment.name,
      category: equipment.category || '',
      model: equipment.model || '',
      manufacturer: equipment.manufacturer || '',
      serialNumber: equipment.serialNumber || '',
      location: equipment.location || '',
      status: equipment.status,
      responsiblePerson: equipment.responsiblePerson || '',
      description: equipment.description || '',
    })
    setIsView(true)
    onOpen()
  }

  const handleDelete = (id: number) => {
    setDeleteId(id)
    onDeleteOpen()
  }

  const confirmDelete = async () => {
    if (deleteId === null) return
    try {
      await equipmentAPI.delete(deleteId)
      toast({ title: '删除成功', status: 'success', duration: 2000 })
      onDeleteClose()
      loadEquipments()
    } catch (error) {
      toast({ title: '删除失败', status: 'error', duration: 2000 })
      onDeleteClose()
    }
  }

  const handleScrap = (equipment: any) => {
    setSelectedEquipment(equipment)
    setScrapReason('')
    setScrapModalOpen(true)
  }

  const confirmScrap = async () => {
    try {
      await equipmentAPI.scrap(selectedEquipment.id, { reason: scrapReason })
      toast({ title: '设备已报废', status: 'success', duration: 2000 })
      setScrapModalOpen(false)
      loadEquipments()
    } catch (error: any) {
      toast({
        title: '报废失败',
        description: error.response?.data?.message,
        status: 'error',
        duration: 3000,
      })
    }
  }

  const handleAdd = () => {
    setSelectedEquipment(null)
    setFormData({
      code: `EQ${Date.now().toString().slice(-6)}`,
      name: '',
      category: '',
      model: '',
      manufacturer: '',
      serialNumber: '',
      location: '',
      status: 'normal',
      responsiblePerson: '',
      description: '',
    })
    setIsView(false)
    onOpen()
  }

  return (
    <Box pt={{ base: '130px', md: '80px', xl: '80px' }}>
      <Flex justify="space-between" align="center" mb={6}>
        <Heading size="lg">设备台账</Heading>
        <Button
          leftIcon={<FiPlus />}
          colorScheme="brand"
          onClick={handleAdd}
        >
          新增设备
        </Button>
      </Flex>

      <Flex mb={6} gap={4}>
        <InputGroup maxW="300px">
          <InputLeftElement pointerEvents="none">
            <FiSearch color="gray.300" />
          </InputLeftElement>
          <Input
            placeholder="搜索设备名称/编号"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </InputGroup>
        <Select
          maxW="200px"
          placeholder="状态"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="normal">正常</option>
          <option value="warning">预警</option>
          <option value="fault">故障</option>
          <option value="maintenance">保养中</option>
          <option value="scrapped">已报废</option>
        </Select>
      </Flex>

      <Box bg="white" borderRadius="lg" boxShadow="sm" overflow="hidden">
        <Table variant="simple">
          <Thead bg="gray.50">
            <Tr>
              <Th>设备编号</Th>
              <Th>设备名称</Th>
              <Th>类别</Th>
              <Th>位置</Th>
              <Th>负责人</Th>
              <Th>状态</Th>
              <Th>操作</Th>
            </Tr>
          </Thead>
          <Tbody>
            {equipments.map((eq) => (
              <Tr key={eq.id}>
                <Td fontWeight="medium">{eq.code}</Td>
                <Td>{eq.name}</Td>
                <Td>{eq.category || '-'}</Td>
                <Td>{eq.location || '-'}</Td>
                <Td>{eq.responsiblePerson || '-'}</Td>
                <Td>
                  <Badge colorScheme={statusMap[eq.status]?.color || 'gray'}>
                    {statusMap[eq.status]?.label || eq.status}
                  </Badge>
                </Td>
                <Td>
                  <HStack spacing={2}>
                    <IconButton
                      icon={<FiEye />}
                      size="sm"
                      variant="ghost"
                      onClick={() => handleView(eq)}
                      aria-label="查看"
                    />
                    {eq.status !== 'scrapped' && (
                      <>
                        <IconButton
                          icon={<FiEdit />}
                          size="sm"
                          variant="ghost"
                          onClick={() => handleEdit(eq)}
                          aria-label="编辑"
                        />
                        <IconButton
                          icon={<FiAlertOctagon />}
                          size="sm"
                          variant="ghost"
                          colorScheme="orange"
                          onClick={() => handleScrap(eq)}
                          aria-label="报废"
                        />
                        <IconButton
                          icon={<FiTrash2 />}
                          size="sm"
                          variant="ghost"
                          colorScheme="red"
                          onClick={() => handleDelete(eq.id)}
                          aria-label="删除"
                        />
                      </>
                    )}
                  </HStack>
                </Td>
              </Tr>
            ))}
          </Tbody>
        </Table>
        <Flex justify="space-between" p={4} align="center">
          <Text color="gray.500">共 {total} 条记录</Text>
          <HStack>
            <Button
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              isDisabled={page === 1}
            >
              上一页
            </Button>
            <Text>第 {page} 页</Text>
            <Button
              size="sm"
              onClick={() => setPage((p) => p + 1)}
              isDisabled={equipments.length < 10}
            >
              下一页
            </Button>
          </HStack>
        </Flex>
      </Box>

      <Modal isOpen={isOpen} onClose={onClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            {isView ? '设备详情' : selectedEquipment ? '编辑设备' : '新增设备'}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <SimpleGrid columns={2} spacing={4}>
              <FormControl isReadOnly={isView}>
                <FormLabel>设备编号</FormLabel>
                <Input
                  value={formData.code}
                  onChange={(e) =>
                    setFormData({ ...formData, code: e.target.value })
                  }
                />
              </FormControl>
              <FormControl isReadOnly={isView}>
                <FormLabel>设备名称</FormLabel>
                <Input
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                />
              </FormControl>
              <FormControl isReadOnly={isView}>
                <FormLabel>类别</FormLabel>
                <Input
                  value={formData.category}
                  onChange={(e) =>
                    setFormData({ ...formData, category: e.target.value })
                  }
                />
              </FormControl>
              <FormControl isReadOnly={isView}>
                <FormLabel>型号</FormLabel>
                <Input
                  value={formData.model}
                  onChange={(e) =>
                    setFormData({ ...formData, model: e.target.value })
                  }
                />
              </FormControl>
              <FormControl isReadOnly={isView}>
                <FormLabel>制造商</FormLabel>
                <Input
                  value={formData.manufacturer}
                  onChange={(e) =>
                    setFormData({ ...formData, manufacturer: e.target.value })
                  }
                />
              </FormControl>
              <FormControl isReadOnly={isView}>
                <FormLabel>序列号</FormLabel>
                <Input
                  value={formData.serialNumber}
                  onChange={(e) =>
                    setFormData({ ...formData, serialNumber: e.target.value })
                  }
                />
              </FormControl>
              <FormControl isReadOnly={isView}>
                <FormLabel>位置</FormLabel>
                <Input
                  value={formData.location}
                  onChange={(e) =>
                    setFormData({ ...formData, location: e.target.value })
                  }
                />
              </FormControl>
              <FormControl isReadOnly={isView}>
                <FormLabel>负责人</FormLabel>
                <Input
                  value={formData.responsiblePerson}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      responsiblePerson: e.target.value,
                    })
                  }
                />
              </FormControl>
              <FormControl isReadOnly={isView}>
                <FormLabel>状态</FormLabel>
                <Select
                  value={formData.status}
                  onChange={(e) =>
                    setFormData({ ...formData, status: e.target.value })
                  }
                >
                  <option value="normal">正常</option>
                  <option value="warning">预警</option>
                  <option value="fault">故障</option>
                  <option value="maintenance">保养中</option>
                  {isView && formData.status === 'scrapped' && (
                    <option value="scrapped">已报废</option>
                  )}
                </Select>
              </FormControl>
              <FormControl gridColumn="span 2" isReadOnly={isView}>
                <FormLabel>描述</FormLabel>
                <Textarea
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                />
              </FormControl>
              {isView && selectedEquipment?.status === 'scrapped' && (
                <>
                  <FormControl gridColumn="span 1">
                    <FormLabel>报废日期</FormLabel>
                    <Input
                      value={selectedEquipment?.scrapDate?.split('T')[0] || '-'}
                      isReadOnly
                    />
                  </FormControl>
                  <FormControl gridColumn="span 2">
                    <FormLabel>报废原因</FormLabel>
                    <Textarea
                      value={selectedEquipment?.scrapReason || '-'}
                      isReadOnly
                    />
                  </FormControl>
                </>
              )}
            </SimpleGrid>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>
              关闭
            </Button>
            {!isView && (
              <Button colorScheme="brand" onClick={handleSubmit}>
                {selectedEquipment ? '保存' : '创建'}
              </Button>
            )}
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={scrapModalOpen} onClose={() => setScrapModalOpen(false)}>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>设备报废</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <Text mb={4} color="gray.600">
              确定要报废设备「{selectedEquipment?.name}」吗？报废后该设备将不能再发起报修或安排保养计划。
            </Text>
            <FormControl>
              <FormLabel>报废原因</FormLabel>
              <Textarea
                value={scrapReason}
                onChange={(e) => setScrapReason(e.target.value)}
                placeholder="请输入报废原因..."
              />
            </FormControl>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={() => setScrapModalOpen(false)}>
              取消
            </Button>
            <Button colorScheme="orange" onClick={confirmScrap}>
              确认报废
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <AlertDialog
        isOpen={isDeleteOpen}
        leastDestructiveRef={cancelRef}
        onClose={onDeleteClose}
      >
        <AlertDialogOverlay>
          <AlertDialogContent>
            <AlertDialogHeader fontSize="lg" fontWeight="bold">
              删除确认
            </AlertDialogHeader>
            <AlertDialogBody>
              确定要删除此设备吗？此操作不可撤销。
            </AlertDialogBody>
            <AlertDialogFooter>
              <Button ref={cancelRef} onClick={onDeleteClose}>
                取消
              </Button>
              <Button colorScheme="red" onClick={confirmDelete} ml={3}>
                确认删除
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialogOverlay>
      </AlertDialog>
    </Box>
  )
}
